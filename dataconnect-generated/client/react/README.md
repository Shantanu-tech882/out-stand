# Generated React README
This README will guide you through the process of using the generated React SDK package for the connector `default`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `JavaScript README`, you can find it at [`client/README.md`](../README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

You can use this generated SDK by importing from the package `@smartstudy/dataconnect-client-generated/react` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#react).

# Table of Contents
- [**Overview**](#generated-react-readme)
- [**TanStack Query Firebase & TanStack React Query**](#tanstack-query-firebase-tanstack-react-query)
  - [*Package Installation*](#installing-tanstack-query-firebase-and-tanstack-react-query-packages)
  - [*Configuring TanStack Query*](#configuring-tanstack-query)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetMyProfile*](#getmyprofile)
  - [*GetMySubjects*](#getmysubjects)
  - [*GetMySubjectTopics*](#getmysubjecttopics)
  - [*GetMyNotes*](#getmynotes)
  - [*GetMyNotesForSubject*](#getmynotesforsubject)
  - [*GetMyStudyPreference*](#getmystudypreference)
  - [*GetMyStudyPlans*](#getmystudyplans)
  - [*GetMyActiveStudyPlanTasks*](#getmyactivestudyplantasks)
  - [*GetMyQuizzes*](#getmyquizzes)
  - [*GetMyFlashcardDecks*](#getmyflashcarddecks)
  - [*GetMyGamificationProfile*](#getmygamificationprofile)
  - [*GetMyAchievements*](#getmyachievements)
  - [*GetMyCreditReservations*](#getmycreditreservations)
  - [*GetMySubscription*](#getmysubscription)
  - [*GetAvailableAIModels*](#getavailableaimodels)
  - [*GetMyAIUsageLogs*](#getmyaiusagelogs)
  - [*GetMyPayments*](#getmypayments)
  - [*GetMyReviewTopics*](#getmyreviewtopics)
- [**Mutations**](#mutations)
  - [*CreateMyProfile*](#createmyprofile)
  - [*CreateMySubject*](#createmysubject)
  - [*UpdateMySubject*](#updatemysubject)
  - [*DeleteMySubject*](#deletemysubject)
  - [*CreateMyTopic*](#createmytopic)
  - [*UpdateMyTopic*](#updatemytopic)
  - [*DeleteMyTopic*](#deletemytopic)
  - [*CreateMyNote*](#createmynote)
  - [*UpdateMyNote*](#updatemynote)
  - [*DeleteMyNote*](#deletemynote)
  - [*CreateMyStudyPreference*](#createmystudypreference)
  - [*UpdateMyStudyPreference*](#updatemystudypreference)
  - [*UpdateMyProfile*](#updatemyprofile)
  - [*CreateMyStudyPlan*](#createmystudyplan)
  - [*UpdateMyStudyPlan*](#updatemystudyplan)
  - [*DeleteMyStudyPlan*](#deletemystudyplan)
  - [*CreateMyStudyTask*](#createmystudytask)
  - [*UpdateMyStudyTask*](#updatemystudytask)
  - [*DeleteMyStudyTask*](#deletemystudytask)
  - [*CreateMyQuiz*](#createmyquiz)
  - [*UpdateMyQuiz*](#updatemyquiz)
  - [*DeleteMyQuiz*](#deletemyquiz)
  - [*CreateMyQuizQuestion*](#createmyquizquestion)
  - [*UpdateMyQuizQuestion*](#updatemyquizquestion)
  - [*DeleteMyQuizQuestion*](#deletemyquizquestion)
  - [*RecordMyQuizAttempt*](#recordmyquizattempt)
  - [*CreateMyFlashcardDeck*](#createmyflashcarddeck)
  - [*UpdateMyFlashcardDeck*](#updatemyflashcarddeck)
  - [*DeleteMyFlashcardDeck*](#deletemyflashcarddeck)
  - [*CreateMyFlashcard*](#createmyflashcard)
  - [*UpdateMyFlashcard*](#updatemyflashcard)
  - [*DeleteMyFlashcard*](#deletemyflashcard)
  - [*AdminCreateUserGamificationProfile*](#admincreateusergamificationprofile)
  - [*AdminUpdateUserGamificationProfile*](#adminupdateusergamificationprofile)
  - [*AdminDeleteUserGamificationProfile*](#admindeleteusergamificationprofile)
  - [*AdminCreateUserAchievement*](#admincreateuserachievement)
  - [*AdminDeleteUserAchievement*](#admindeleteuserachievement)
  - [*UpdateMyTopicReview*](#updatemytopicreview)

# TanStack Query Firebase & TanStack React Query
This SDK provides [React](https://react.dev/) hooks generated specific to your application, for the operations found in the connector `default`. These hooks are generated using [TanStack Query Firebase](https://react-query-firebase.invertase.dev/) by our partners at Invertase, a library built on top of [TanStack React Query v5](https://tanstack.com/query/v5/docs/framework/react/overview).

***You do not need to be familiar with Tanstack Query or Tanstack Query Firebase to use this SDK.*** However, you may find it useful to learn more about them, as they will empower you as a user of this Generated React SDK.

## Installing TanStack Query Firebase and TanStack React Query Packages
In order to use the React generated SDK, you must install the `TanStack React Query` and `TanStack Query Firebase` packages.
```bash
npm i --save @tanstack/react-query @tanstack-query-firebase/react
```
```bash
npm i --save firebase@latest # Note: React has a peer dependency on ^11.3.0
```

You can also follow the installation instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#tanstack-install), or the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react) and [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/installation).

## Configuring TanStack Query
In order to use the React generated SDK in your application, you must wrap your application's component tree in a `QueryClientProvider` component from TanStack React Query. None of your generated React SDK hooks will work without this provider.

```javascript
import { QueryClientProvider } from '@tanstack/react-query';

// Create a TanStack Query client instance
const queryClient = new QueryClient()

function App() {
  return (
    // Provide the client to your App
    <QueryClientProvider client={queryClient}>
      <MyApplication />
    </QueryClientProvider>
  )
}
```

To learn more about `QueryClientProvider`, see the [TanStack React Query documentation](https://tanstack.com/query/latest/docs/framework/react/quick-start) and the [TanStack Query Firebase documentation](https://invertase.docs.page/tanstack-query-firebase/react#usage).

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `default`.

You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#emulator-react-angular).

```javascript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) using the hooks provided from your generated React SDK.

# Queries

The React generated SDK provides Query hook functions that call and return [`useDataConnectQuery`](https://react-query-firebase.invertase.dev/react/data-connect/querying) hooks from TanStack Query Firebase.

Calling these hook functions will return a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and the most recent data returned by the Query, among other things. To learn more about these hooks and how to use them, see the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react/data-connect/querying).

TanStack React Query caches the results of your Queries, so using the same Query hook function in multiple places in your application allows the entire application to automatically see updates to that Query's data.

Query hooks execute their Queries automatically when called, and periodically refresh, unless you change the `queryOptions` for the Query. To learn how to stop a Query from automatically executing, including how to make a query "lazy", see the [TanStack React Query documentation](https://tanstack.com/query/latest/docs/framework/react/guides/disabling-queries).

To learn more about TanStack React Query's Queries, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/queries).

## Using Query Hooks
Here's a general overview of how to use the generated Query hooks in your code:

- If the Query has no variables, the Query hook function does not require arguments.
- If the Query has any required variables, the Query hook function will require at least one argument: an object that contains all the required variables for the Query.
- If the Query has some required and some optional variables, only required variables are necessary in the variables argument object, and optional variables may be provided as well.
- If all of the Query's variables are optional, the Query hook function does not require any arguments.
- Query hook functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.
- Query hooks functions can be called with or without passing in an `options` argument of type `useDataConnectQueryOptions`. To learn more about the `options` argument, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/query-options).
  - ***Special case:***  If the Query has all optional variables and you would like to provide an `options` argument to the Query hook function without providing any variables, you must pass `undefined` where you would normally pass the Query's variables, and then may provide the `options` argument.

Below are examples of how to use the `default` connector's generated Query hook functions to execute each Query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#operations-react-angular).

## GetMyProfile
You can execute the `GetMyProfile` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyProfile(dc: DataConnect, vars: GetMyProfileVariables, options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, GetMyProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyProfile(vars: GetMyProfileVariables, options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, GetMyProfileVariables>;
```

### Variables
The `GetMyProfile` Query requires an argument of type `GetMyProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyProfileVariables {
  userId: string;
}
```
### Return Type
Recall that calling the `GetMyProfile` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyProfile` Query is of type `GetMyProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyProfileData {
  profiles: ({
    id: UUIDString;
    userId: string;
    name: string;
    university: string;
    onboardingCompleted: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Profile_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyProfile`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyProfileComponent() {
  // The `useGetMyProfile` Query hook requires an argument of type `GetMyProfileVariables`:
  const getMyProfileVars: GetMyProfileVariables = {
    userId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyProfile(getMyProfileVars);
  // Variables can be defined inline as well.
  const query = useGetMyProfile({ userId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyProfile(dataConnect, getMyProfileVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyProfile(getMyProfileVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyProfile(dataConnect, getMyProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.profiles);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMySubjects
You can execute the `GetMySubjects` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMySubjects(dc: DataConnect, options?: useDataConnectQueryOptions<GetMySubjectsData>): UseDataConnectQueryResult<GetMySubjectsData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMySubjects(options?: useDataConnectQueryOptions<GetMySubjectsData>): UseDataConnectQueryResult<GetMySubjectsData, undefined>;
```

### Variables
The `GetMySubjects` Query has no variables.
### Return Type
Recall that calling the `GetMySubjects` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMySubjects` Query is of type `GetMySubjectsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMySubjectsData {
  subjects: ({
    id: UUIDString;
    userId: string;
    name: string;
    examDate: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMySubjects`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetMySubjects } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMySubjectsComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMySubjects();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMySubjects(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubjects(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubjects(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.subjects);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMySubjectTopics
You can execute the `GetMySubjectTopics` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMySubjectTopics(dc: DataConnect, vars: GetMySubjectTopicsVariables, options?: useDataConnectQueryOptions<GetMySubjectTopicsData>): UseDataConnectQueryResult<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMySubjectTopics(vars: GetMySubjectTopicsVariables, options?: useDataConnectQueryOptions<GetMySubjectTopicsData>): UseDataConnectQueryResult<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
```

### Variables
The `GetMySubjectTopics` Query requires an argument of type `GetMySubjectTopicsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMySubjectTopicsVariables {
  subjectId: UUIDString;
}
```
### Return Type
Recall that calling the `GetMySubjectTopics` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMySubjectTopics` Query is of type `GetMySubjectTopicsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMySubjectTopicsData {
  subjects: ({
    id: UUIDString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMySubjectTopics`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMySubjectTopicsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMySubjectTopics } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMySubjectTopicsComponent() {
  // The `useGetMySubjectTopics` Query hook requires an argument of type `GetMySubjectTopicsVariables`:
  const getMySubjectTopicsVars: GetMySubjectTopicsVariables = {
    subjectId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMySubjectTopics(getMySubjectTopicsVars);
  // Variables can be defined inline as well.
  const query = useGetMySubjectTopics({ subjectId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMySubjectTopics(dataConnect, getMySubjectTopicsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubjectTopics(getMySubjectTopicsVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubjectTopics(dataConnect, getMySubjectTopicsVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.subjects);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyNotes
You can execute the `GetMyNotes` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyNotes(dc: DataConnect, options?: useDataConnectQueryOptions<GetMyNotesData>): UseDataConnectQueryResult<GetMyNotesData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyNotes(options?: useDataConnectQueryOptions<GetMyNotesData>): UseDataConnectQueryResult<GetMyNotesData, undefined>;
```

### Variables
The `GetMyNotes` Query has no variables.
### Return Type
Recall that calling the `GetMyNotes` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyNotes` Query is of type `GetMyNotesData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyNotesData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyNotes`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetMyNotes } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyNotesComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyNotes();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyNotes(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyNotes(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyNotes(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.notes);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyNotesForSubject
You can execute the `GetMyNotesForSubject` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyNotesForSubject(dc: DataConnect, vars: GetMyNotesForSubjectVariables, options?: useDataConnectQueryOptions<GetMyNotesForSubjectData>): UseDataConnectQueryResult<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyNotesForSubject(vars: GetMyNotesForSubjectVariables, options?: useDataConnectQueryOptions<GetMyNotesForSubjectData>): UseDataConnectQueryResult<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
```

### Variables
The `GetMyNotesForSubject` Query requires an argument of type `GetMyNotesForSubjectVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyNotesForSubjectVariables {
  subjectId: UUIDString;
}
```
### Return Type
Recall that calling the `GetMyNotesForSubject` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyNotesForSubject` Query is of type `GetMyNotesForSubjectData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyNotesForSubjectData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyNotesForSubject`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyNotesForSubjectVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyNotesForSubject } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyNotesForSubjectComponent() {
  // The `useGetMyNotesForSubject` Query hook requires an argument of type `GetMyNotesForSubjectVariables`:
  const getMyNotesForSubjectVars: GetMyNotesForSubjectVariables = {
    subjectId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyNotesForSubject(getMyNotesForSubjectVars);
  // Variables can be defined inline as well.
  const query = useGetMyNotesForSubject({ subjectId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyNotesForSubject(dataConnect, getMyNotesForSubjectVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyNotesForSubject(getMyNotesForSubjectVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyNotesForSubject(dataConnect, getMyNotesForSubjectVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.notes);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyStudyPreference
You can execute the `GetMyStudyPreference` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyStudyPreference(dc: DataConnect, options?: useDataConnectQueryOptions<GetMyStudyPreferenceData>): UseDataConnectQueryResult<GetMyStudyPreferenceData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyStudyPreference(options?: useDataConnectQueryOptions<GetMyStudyPreferenceData>): UseDataConnectQueryResult<GetMyStudyPreferenceData, undefined>;
```

### Variables
The `GetMyStudyPreference` Query has no variables.
### Return Type
Recall that calling the `GetMyStudyPreference` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyStudyPreference` Query is of type `GetMyStudyPreferenceData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyStudyPreferenceData {
  studyPreferences: ({
    id: UUIDString;
    userId: string;
    weekdayMinutes: number;
    weekendMinutes: number;
    preferredPeriod: PreferredStudyPeriod;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & StudyPreference_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyStudyPreference`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetMyStudyPreference } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyStudyPreferenceComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyStudyPreference();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyStudyPreference(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyStudyPreference(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyStudyPreference(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.studyPreferences);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyStudyPlans
You can execute the `GetMyStudyPlans` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyStudyPlans(dc: DataConnect, vars?: GetMyStudyPlansVariables, options?: useDataConnectQueryOptions<GetMyStudyPlansData>): UseDataConnectQueryResult<GetMyStudyPlansData, GetMyStudyPlansVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyStudyPlans(vars?: GetMyStudyPlansVariables, options?: useDataConnectQueryOptions<GetMyStudyPlansData>): UseDataConnectQueryResult<GetMyStudyPlansData, GetMyStudyPlansVariables>;
```

### Variables
The `GetMyStudyPlans` Query has an optional argument of type `GetMyStudyPlansVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyStudyPlansVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyStudyPlans` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyStudyPlans` Query is of type `GetMyStudyPlansData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyStudyPlansData {
  studyPlans: ({
    id: UUIDString;
    userId: string;
    version: number;
    isActive: boolean;
    summary?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyStudyPlans`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyStudyPlansVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyStudyPlans } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyStudyPlansComponent() {
  // The `useGetMyStudyPlans` Query hook has an optional argument of type `GetMyStudyPlansVariables`:
  const getMyStudyPlansVars: GetMyStudyPlansVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyStudyPlans(getMyStudyPlansVars);
  // Variables can be defined inline as well.
  const query = useGetMyStudyPlans({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyStudyPlansVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyStudyPlans();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyStudyPlans(dataConnect, getMyStudyPlansVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyStudyPlans(getMyStudyPlansVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyStudyPlans(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyStudyPlans(dataConnect, getMyStudyPlansVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.studyPlans);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyActiveStudyPlanTasks
You can execute the `GetMyActiveStudyPlanTasks` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyActiveStudyPlanTasks(dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables, options?: useDataConnectQueryOptions<GetMyActiveStudyPlanTasksData>): UseDataConnectQueryResult<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyActiveStudyPlanTasks(vars: GetMyActiveStudyPlanTasksVariables, options?: useDataConnectQueryOptions<GetMyActiveStudyPlanTasksData>): UseDataConnectQueryResult<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
```

### Variables
The `GetMyActiveStudyPlanTasks` Query requires an argument of type `GetMyActiveStudyPlanTasksVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyActiveStudyPlanTasksVariables {
  startDate: TimestampString;
  endDate: TimestampString;
}
```
### Return Type
Recall that calling the `GetMyActiveStudyPlanTasks` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyActiveStudyPlanTasks` Query is of type `GetMyActiveStudyPlanTasksData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyActiveStudyPlanTasksData {
  studyPlans: ({
    id: UUIDString;
    version: number;
    summary?: string | null;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyActiveStudyPlanTasks`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyActiveStudyPlanTasksVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyActiveStudyPlanTasks } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyActiveStudyPlanTasksComponent() {
  // The `useGetMyActiveStudyPlanTasks` Query hook requires an argument of type `GetMyActiveStudyPlanTasksVariables`:
  const getMyActiveStudyPlanTasksVars: GetMyActiveStudyPlanTasksVariables = {
    startDate: ..., 
    endDate: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyActiveStudyPlanTasks(getMyActiveStudyPlanTasksVars);
  // Variables can be defined inline as well.
  const query = useGetMyActiveStudyPlanTasks({ startDate: ..., endDate: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyActiveStudyPlanTasks(dataConnect, getMyActiveStudyPlanTasksVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyActiveStudyPlanTasks(getMyActiveStudyPlanTasksVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyActiveStudyPlanTasks(dataConnect, getMyActiveStudyPlanTasksVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.studyPlans);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyQuizzes
You can execute the `GetMyQuizzes` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyQuizzes(dc: DataConnect, vars?: GetMyQuizzesVariables, options?: useDataConnectQueryOptions<GetMyQuizzesData>): UseDataConnectQueryResult<GetMyQuizzesData, GetMyQuizzesVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyQuizzes(vars?: GetMyQuizzesVariables, options?: useDataConnectQueryOptions<GetMyQuizzesData>): UseDataConnectQueryResult<GetMyQuizzesData, GetMyQuizzesVariables>;
```

### Variables
The `GetMyQuizzes` Query has an optional argument of type `GetMyQuizzesVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyQuizzesVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyQuizzes` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyQuizzes` Query is of type `GetMyQuizzesData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyQuizzesData {
  quizzes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    noteId?: UUIDString | null;
    title: string;
    difficulty: string;
    createdAt: TimestampString;
    questions: ({
      id: UUIDString;
      quizId: UUIDString;
      question: string;
      type: string;
      options: string;
      answer: string;
      explanation: string;
    } & QuizQuestion_Key)[];
    attempts: ({
      id: UUIDString;
      userId: string;
      quizId: UUIDString;
      score: number;
      totalQuestions: number;
      createdAt: TimestampString;
    } & QuizAttempt_Key)[];
  } & Quiz_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyQuizzes`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyQuizzesVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyQuizzes } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyQuizzesComponent() {
  // The `useGetMyQuizzes` Query hook has an optional argument of type `GetMyQuizzesVariables`:
  const getMyQuizzesVars: GetMyQuizzesVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyQuizzes(getMyQuizzesVars);
  // Variables can be defined inline as well.
  const query = useGetMyQuizzes({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyQuizzesVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyQuizzes();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyQuizzes(dataConnect, getMyQuizzesVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyQuizzes(getMyQuizzesVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyQuizzes(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyQuizzes(dataConnect, getMyQuizzesVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.quizzes);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyFlashcardDecks
You can execute the `GetMyFlashcardDecks` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyFlashcardDecks(dc: DataConnect, vars?: GetMyFlashcardDecksVariables, options?: useDataConnectQueryOptions<GetMyFlashcardDecksData>): UseDataConnectQueryResult<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyFlashcardDecks(vars?: GetMyFlashcardDecksVariables, options?: useDataConnectQueryOptions<GetMyFlashcardDecksData>): UseDataConnectQueryResult<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
```

### Variables
The `GetMyFlashcardDecks` Query has an optional argument of type `GetMyFlashcardDecksVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyFlashcardDecksVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyFlashcardDecks` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyFlashcardDecks` Query is of type `GetMyFlashcardDecksData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyFlashcardDecksData {
  flashcardDecks: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    createdAt: TimestampString;
    cards: ({
      id: UUIDString;
      deckId: UUIDString;
      topicId?: UUIDString | null;
      front: string;
      back: string;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Flashcard_Key)[];
  } & FlashcardDeck_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyFlashcardDecks`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyFlashcardDecksVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyFlashcardDecks } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyFlashcardDecksComponent() {
  // The `useGetMyFlashcardDecks` Query hook has an optional argument of type `GetMyFlashcardDecksVariables`:
  const getMyFlashcardDecksVars: GetMyFlashcardDecksVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyFlashcardDecks(getMyFlashcardDecksVars);
  // Variables can be defined inline as well.
  const query = useGetMyFlashcardDecks({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyFlashcardDecksVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyFlashcardDecks();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyFlashcardDecks(dataConnect, getMyFlashcardDecksVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyFlashcardDecks(getMyFlashcardDecksVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyFlashcardDecks(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyFlashcardDecks(dataConnect, getMyFlashcardDecksVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.flashcardDecks);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyGamificationProfile
You can execute the `GetMyGamificationProfile` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyGamificationProfile(dc: DataConnect, options?: useDataConnectQueryOptions<GetMyGamificationProfileData>): UseDataConnectQueryResult<GetMyGamificationProfileData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyGamificationProfile(options?: useDataConnectQueryOptions<GetMyGamificationProfileData>): UseDataConnectQueryResult<GetMyGamificationProfileData, undefined>;
```

### Variables
The `GetMyGamificationProfile` Query has no variables.
### Return Type
Recall that calling the `GetMyGamificationProfile` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyGamificationProfile` Query is of type `GetMyGamificationProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyGamificationProfileData {
  gamificationProfiles: ({
    id: UUIDString;
    userId: string;
    xp: number;
    level: number;
    streakDays: number;
    lastStudyDate?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & GamificationProfile_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyGamificationProfile`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetMyGamificationProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyGamificationProfileComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyGamificationProfile();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyGamificationProfile(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyGamificationProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyGamificationProfile(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.gamificationProfiles);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyAchievements
You can execute the `GetMyAchievements` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyAchievements(dc: DataConnect, vars?: GetMyAchievementsVariables, options?: useDataConnectQueryOptions<GetMyAchievementsData>): UseDataConnectQueryResult<GetMyAchievementsData, GetMyAchievementsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyAchievements(vars?: GetMyAchievementsVariables, options?: useDataConnectQueryOptions<GetMyAchievementsData>): UseDataConnectQueryResult<GetMyAchievementsData, GetMyAchievementsVariables>;
```

### Variables
The `GetMyAchievements` Query has an optional argument of type `GetMyAchievementsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyAchievementsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyAchievements` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyAchievements` Query is of type `GetMyAchievementsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyAchievementsData {
  userAchievements: ({
    id: UUIDString;
    userId: string;
    achievementKey: string;
    unlockedAt: TimestampString;
  } & UserAchievement_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyAchievements`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyAchievementsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyAchievements } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyAchievementsComponent() {
  // The `useGetMyAchievements` Query hook has an optional argument of type `GetMyAchievementsVariables`:
  const getMyAchievementsVars: GetMyAchievementsVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyAchievements(getMyAchievementsVars);
  // Variables can be defined inline as well.
  const query = useGetMyAchievements({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyAchievementsVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyAchievements();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyAchievements(dataConnect, getMyAchievementsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyAchievements(getMyAchievementsVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyAchievements(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyAchievements(dataConnect, getMyAchievementsVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.userAchievements);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyCreditReservations
You can execute the `GetMyCreditReservations` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyCreditReservations(dc: DataConnect, vars?: GetMyCreditReservationsVariables, options?: useDataConnectQueryOptions<GetMyCreditReservationsData>): UseDataConnectQueryResult<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyCreditReservations(vars?: GetMyCreditReservationsVariables, options?: useDataConnectQueryOptions<GetMyCreditReservationsData>): UseDataConnectQueryResult<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
```

### Variables
The `GetMyCreditReservations` Query has an optional argument of type `GetMyCreditReservationsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyCreditReservationsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyCreditReservations` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyCreditReservations` Query is of type `GetMyCreditReservationsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyCreditReservationsData {
  aICreditReservations: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsReserved: number;
    status: ReservationStatus;
    billingCycleStart: TimestampString;
    billingCycleEnd: TimestampString;
    settledAt?: TimestampString | null;
    releasedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AICreditReservation_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyCreditReservations`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyCreditReservationsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyCreditReservations } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyCreditReservationsComponent() {
  // The `useGetMyCreditReservations` Query hook has an optional argument of type `GetMyCreditReservationsVariables`:
  const getMyCreditReservationsVars: GetMyCreditReservationsVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyCreditReservations(getMyCreditReservationsVars);
  // Variables can be defined inline as well.
  const query = useGetMyCreditReservations({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyCreditReservationsVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyCreditReservations();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyCreditReservations(dataConnect, getMyCreditReservationsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyCreditReservations(getMyCreditReservationsVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyCreditReservations(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyCreditReservations(dataConnect, getMyCreditReservationsVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.aICreditReservations);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMySubscription
You can execute the `GetMySubscription` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMySubscription(dc: DataConnect, options?: useDataConnectQueryOptions<GetMySubscriptionData>): UseDataConnectQueryResult<GetMySubscriptionData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMySubscription(options?: useDataConnectQueryOptions<GetMySubscriptionData>): UseDataConnectQueryResult<GetMySubscriptionData, undefined>;
```

### Variables
The `GetMySubscription` Query has no variables.
### Return Type
Recall that calling the `GetMySubscription` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMySubscription` Query is of type `GetMySubscriptionData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMySubscriptionData {
  userSubscriptions: ({
    id: UUIDString;
    userId: string;
    tier: SubscriptionTier;
    monthlyCredits: number;
    extraCredits: number;
    renewsAt: TimestampString;
    version: number;
    pendingCredits: number;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserSubscription_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMySubscription`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetMySubscription } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMySubscriptionComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMySubscription();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMySubscription(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubscription(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMySubscription(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.userSubscriptions);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetAvailableAIModels
You can execute the `GetAvailableAIModels` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetAvailableAiModels(dc: DataConnect, options?: useDataConnectQueryOptions<GetAvailableAiModelsData>): UseDataConnectQueryResult<GetAvailableAiModelsData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetAvailableAiModels(options?: useDataConnectQueryOptions<GetAvailableAiModelsData>): UseDataConnectQueryResult<GetAvailableAiModelsData, undefined>;
```

### Variables
The `GetAvailableAIModels` Query has no variables.
### Return Type
Recall that calling the `GetAvailableAIModels` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetAvailableAIModels` Query is of type `GetAvailableAiModelsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetAvailableAiModelsData {
  aIModelRegistries: ({
    id: string;
    provider: string;
    displayName: string;
    description: string;
    capability: string;
    creditCost: number;
    available: boolean;
    requiredTier: SubscriptionTier;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AIModelRegistry_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetAvailableAIModels`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';
import { useGetAvailableAiModels } from '@smartstudy/dataconnect-client-generated/react'

export default function GetAvailableAiModelsComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetAvailableAiModels();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetAvailableAiModels(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetAvailableAiModels(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetAvailableAiModels(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.aIModelRegistries);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyAIUsageLogs
You can execute the `GetMyAIUsageLogs` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyAiUsageLogs(dc: DataConnect, vars?: GetMyAiUsageLogsVariables, options?: useDataConnectQueryOptions<GetMyAiUsageLogsData>): UseDataConnectQueryResult<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyAiUsageLogs(vars?: GetMyAiUsageLogsVariables, options?: useDataConnectQueryOptions<GetMyAiUsageLogsData>): UseDataConnectQueryResult<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
```

### Variables
The `GetMyAIUsageLogs` Query has an optional argument of type `GetMyAiUsageLogsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyAiUsageLogsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyAIUsageLogs` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyAIUsageLogs` Query is of type `GetMyAiUsageLogsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyAiUsageLogsData {
  aIUsageLogs: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsUsed: number;
    status: string;
    createdAt: TimestampString;
  } & AIUsageLog_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyAIUsageLogs`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyAiUsageLogsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyAiUsageLogs } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyAiUsageLogsComponent() {
  // The `useGetMyAiUsageLogs` Query hook has an optional argument of type `GetMyAiUsageLogsVariables`:
  const getMyAiUsageLogsVars: GetMyAiUsageLogsVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyAiUsageLogs(getMyAiUsageLogsVars);
  // Variables can be defined inline as well.
  const query = useGetMyAiUsageLogs({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyAiUsageLogsVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyAiUsageLogs();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyAiUsageLogs(dataConnect, getMyAiUsageLogsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyAiUsageLogs(getMyAiUsageLogsVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyAiUsageLogs(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyAiUsageLogs(dataConnect, getMyAiUsageLogsVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.aIUsageLogs);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyPayments
You can execute the `GetMyPayments` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyPayments(dc: DataConnect, vars?: GetMyPaymentsVariables, options?: useDataConnectQueryOptions<GetMyPaymentsData>): UseDataConnectQueryResult<GetMyPaymentsData, GetMyPaymentsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyPayments(vars?: GetMyPaymentsVariables, options?: useDataConnectQueryOptions<GetMyPaymentsData>): UseDataConnectQueryResult<GetMyPaymentsData, GetMyPaymentsVariables>;
```

### Variables
The `GetMyPayments` Query has an optional argument of type `GetMyPaymentsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyPaymentsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyPayments` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyPayments` Query is of type `GetMyPaymentsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyPaymentsData {
  payments: ({
    id: UUIDString;
    userId: string;
    amount: number;
    currency: string;
    type: PaymentType;
    tier?: SubscriptionTier | null;
    creditsPurchased?: number | null;
    status: PaymentStatus;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Payment_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyPayments`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyPaymentsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyPayments } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyPaymentsComponent() {
  // The `useGetMyPayments` Query hook has an optional argument of type `GetMyPaymentsVariables`:
  const getMyPaymentsVars: GetMyPaymentsVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyPayments(getMyPaymentsVars);
  // Variables can be defined inline as well.
  const query = useGetMyPayments({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyPaymentsVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyPayments();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyPayments(dataConnect, getMyPaymentsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyPayments(getMyPaymentsVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyPayments(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyPayments(dataConnect, getMyPaymentsVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.payments);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetMyReviewTopics
You can execute the `GetMyReviewTopics` Query using the following Query hook function, which is defined in [client/react/index.d.ts](./index.d.ts):

```javascript
useGetMyReviewTopics(dc: DataConnect, vars?: GetMyReviewTopicsVariables, options?: useDataConnectQueryOptions<GetMyReviewTopicsData>): UseDataConnectQueryResult<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetMyReviewTopics(vars?: GetMyReviewTopicsVariables, options?: useDataConnectQueryOptions<GetMyReviewTopicsData>): UseDataConnectQueryResult<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
```

### Variables
The `GetMyReviewTopics` Query has an optional argument of type `GetMyReviewTopicsVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetMyReviewTopicsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that calling the `GetMyReviewTopics` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetMyReviewTopics` Query is of type `GetMyReviewTopicsData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetMyReviewTopicsData {
  topics: ({
    id: UUIDString;
    subjectId: UUIDString;
    name: string;
    confidence: number;
    status: TopicStatus;
    reviewStage: number;
    lastReviewedAt?: TimestampString | null;
    nextReviewAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    subject: {
      name: string;
    };
  } & Topic_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetMyReviewTopics`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetMyReviewTopicsVariables } from '@smartstudy/dataconnect-client-generated';
import { useGetMyReviewTopics } from '@smartstudy/dataconnect-client-generated/react'

export default function GetMyReviewTopicsComponent() {
  // The `useGetMyReviewTopics` Query hook has an optional argument of type `GetMyReviewTopicsVariables`:
  const getMyReviewTopicsVars: GetMyReviewTopicsVariables = {
    limit: ..., // optional
    offset: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetMyReviewTopics(getMyReviewTopicsVars);
  // Variables can be defined inline as well.
  const query = useGetMyReviewTopics({ limit: ..., offset: ..., });
  // Since all variables are optional for this Query, you can omit the `GetMyReviewTopicsVariables` argument.
  // (as long as you don't want to provide any `options`!)
  const query = useGetMyReviewTopics();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetMyReviewTopics(dataConnect, getMyReviewTopicsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyReviewTopics(getMyReviewTopicsVars, options);
  // If you'd like to provide options without providing any variables, you must
  // pass `undefined` where you would normally pass the variables.
  const query = useGetMyReviewTopics(undefined, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetMyReviewTopics(dataConnect, getMyReviewTopicsVars /** or undefined */, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.topics);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

# Mutations

The React generated SDK provides Mutations hook functions that call and return [`useDataConnectMutation`](https://react-query-firebase.invertase.dev/react/data-connect/mutations) hooks from TanStack Query Firebase.

Calling these hook functions will return a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, and the most recent data returned by the Mutation, among other things. To learn more about these hooks and how to use them, see the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react/data-connect/mutations).

Mutation hooks do not execute their Mutations automatically when called. Rather, after calling the Mutation hook function and getting a `UseMutationResult` object, you must call the `UseMutationResult.mutate()` function to execute the Mutation.

To learn more about TanStack React Query's Mutations, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/mutations).

## Using Mutation Hooks
Here's a general overview of how to use the generated Mutation hooks in your code:

- Mutation hook functions are not called with the arguments to the Mutation. Instead, arguments are passed to `UseMutationResult.mutate()`.
- If the Mutation has no variables, the `mutate()` function does not require arguments.
- If the Mutation has any required variables, the `mutate()` function will require at least one argument: an object that contains all the required variables for the Mutation.
- If the Mutation has some required and some optional variables, only required variables are necessary in the variables argument object, and optional variables may be provided as well.
- If all of the Mutation's variables are optional, the Mutation hook function does not require any arguments.
- Mutation hook functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.
- Mutation hooks also accept an `options` argument of type `useDataConnectMutationOptions`. To learn more about the `options` argument, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/mutations#mutation-side-effects).
  - `UseMutationResult.mutate()` also accepts an `options` argument of type `useDataConnectMutationOptions`.
  - ***Special case:*** If the Mutation has no arguments (or all optional arguments and you wish to provide none), and you want to pass `options` to `UseMutationResult.mutate()`, you must pass `undefined` where you would normally pass the Mutation's arguments, and then may provide the options argument.

Below are examples of how to use the `default` connector's generated Mutation hook functions to execute each Mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#operations-react-angular).

## CreateMyProfile
You can execute the `CreateMyProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyProfile(options?: useDataConnectMutationOptions<CreateMyProfileData, FirebaseError, CreateMyProfileVariables>): UseDataConnectMutationResult<CreateMyProfileData, CreateMyProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyProfile(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyProfileData, FirebaseError, CreateMyProfileVariables>): UseDataConnectMutationResult<CreateMyProfileData, CreateMyProfileVariables>;
```

### Variables
The `CreateMyProfile` Mutation requires an argument of type `CreateMyProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyProfileVariables {
  userId: string;
  name: string;
  university: string;
}
```
### Return Type
Recall that calling the `CreateMyProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyProfile` Mutation is of type `CreateMyProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyProfileData {
  profile_insert: Profile_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyProfile` Mutation requires an argument of type `CreateMyProfileVariables`:
  const createMyProfileVars: CreateMyProfileVariables = {
    userId: ..., 
    name: ..., 
    university: ..., 
  };
  mutation.mutate(createMyProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., name: ..., university: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.profile_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMySubject
You can execute the `CreateMySubject` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMySubject(options?: useDataConnectMutationOptions<CreateMySubjectData, FirebaseError, CreateMySubjectVariables>): UseDataConnectMutationResult<CreateMySubjectData, CreateMySubjectVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMySubject(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMySubjectData, FirebaseError, CreateMySubjectVariables>): UseDataConnectMutationResult<CreateMySubjectData, CreateMySubjectVariables>;
```

### Variables
The `CreateMySubject` Mutation requires an argument of type `CreateMySubjectVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMySubjectVariables {
  name: string;
  examDate: TimestampString;
}
```
### Return Type
Recall that calling the `CreateMySubject` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMySubject` Mutation is of type `CreateMySubjectData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMySubjectData {
  subject_insert: Subject_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMySubject`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMySubject } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMySubjectComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMySubject();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMySubject(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMySubject(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMySubject(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMySubject` Mutation requires an argument of type `CreateMySubjectVariables`:
  const createMySubjectVars: CreateMySubjectVariables = {
    name: ..., 
    examDate: ..., 
  };
  mutation.mutate(createMySubjectVars);
  // Variables can be defined inline as well.
  mutation.mutate({ name: ..., examDate: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMySubjectVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.subject_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMySubject
You can execute the `UpdateMySubject` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMySubject(options?: useDataConnectMutationOptions<UpdateMySubjectData, FirebaseError, UpdateMySubjectVariables>): UseDataConnectMutationResult<UpdateMySubjectData, UpdateMySubjectVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMySubject(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMySubjectData, FirebaseError, UpdateMySubjectVariables>): UseDataConnectMutationResult<UpdateMySubjectData, UpdateMySubjectVariables>;
```

### Variables
The `UpdateMySubject` Mutation requires an argument of type `UpdateMySubjectVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMySubjectVariables {
  id: UUIDString;
  name: string;
  examDate: TimestampString;
}
```
### Return Type
Recall that calling the `UpdateMySubject` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMySubject` Mutation is of type `UpdateMySubjectData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMySubjectData {
  subject_update?: Subject_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMySubject`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMySubject } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMySubjectComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMySubject();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMySubject(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMySubject(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMySubject(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMySubject` Mutation requires an argument of type `UpdateMySubjectVariables`:
  const updateMySubjectVars: UpdateMySubjectVariables = {
    id: ..., 
    name: ..., 
    examDate: ..., 
  };
  mutation.mutate(updateMySubjectVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., name: ..., examDate: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMySubjectVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.subject_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMySubject
You can execute the `DeleteMySubject` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMySubject(options?: useDataConnectMutationOptions<DeleteMySubjectData, FirebaseError, DeleteMySubjectVariables>): UseDataConnectMutationResult<DeleteMySubjectData, DeleteMySubjectVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMySubject(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMySubjectData, FirebaseError, DeleteMySubjectVariables>): UseDataConnectMutationResult<DeleteMySubjectData, DeleteMySubjectVariables>;
```

### Variables
The `DeleteMySubject` Mutation requires an argument of type `DeleteMySubjectVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMySubjectVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMySubject` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMySubject` Mutation is of type `DeleteMySubjectData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMySubjectData {
  subject_delete?: Subject_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMySubject`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMySubjectVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMySubject } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMySubjectComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMySubject();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMySubject(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMySubject(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMySubject(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMySubject` Mutation requires an argument of type `DeleteMySubjectVariables`:
  const deleteMySubjectVars: DeleteMySubjectVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMySubjectVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMySubjectVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.subject_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyTopic
You can execute the `CreateMyTopic` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyTopic(options?: useDataConnectMutationOptions<CreateMyTopicData, FirebaseError, CreateMyTopicVariables>): UseDataConnectMutationResult<CreateMyTopicData, CreateMyTopicVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyTopic(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyTopicData, FirebaseError, CreateMyTopicVariables>): UseDataConnectMutationResult<CreateMyTopicData, CreateMyTopicVariables>;
```

### Variables
The `CreateMyTopic` Mutation requires an argument of type `CreateMyTopicVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyTopicVariables {
  subjectId: UUIDString;
  name: string;
  confidence: number;
  status: TopicStatus;
}
```
### Return Type
Recall that calling the `CreateMyTopic` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyTopic` Mutation is of type `CreateMyTopicData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyTopicData {
  topic_insert: Topic_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyTopic`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyTopic } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyTopicComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyTopic();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyTopic(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyTopic(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyTopic(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyTopic` Mutation requires an argument of type `CreateMyTopicVariables`:
  const createMyTopicVars: CreateMyTopicVariables = {
    subjectId: ..., 
    name: ..., 
    confidence: ..., 
    status: ..., 
  };
  mutation.mutate(createMyTopicVars);
  // Variables can be defined inline as well.
  mutation.mutate({ subjectId: ..., name: ..., confidence: ..., status: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyTopicVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.topic_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyTopic
You can execute the `UpdateMyTopic` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyTopic(options?: useDataConnectMutationOptions<UpdateMyTopicData, FirebaseError, UpdateMyTopicVariables>): UseDataConnectMutationResult<UpdateMyTopicData, UpdateMyTopicVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyTopic(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyTopicData, FirebaseError, UpdateMyTopicVariables>): UseDataConnectMutationResult<UpdateMyTopicData, UpdateMyTopicVariables>;
```

### Variables
The `UpdateMyTopic` Mutation requires an argument of type `UpdateMyTopicVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyTopicVariables {
  id: UUIDString;
  confidence: number;
  status: TopicStatus;
}
```
### Return Type
Recall that calling the `UpdateMyTopic` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyTopic` Mutation is of type `UpdateMyTopicData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyTopicData {
  topic_update?: Topic_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyTopic`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyTopic } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyTopicComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyTopic();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyTopic(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyTopic(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyTopic(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyTopic` Mutation requires an argument of type `UpdateMyTopicVariables`:
  const updateMyTopicVars: UpdateMyTopicVariables = {
    id: ..., 
    confidence: ..., 
    status: ..., 
  };
  mutation.mutate(updateMyTopicVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., confidence: ..., status: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyTopicVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.topic_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyTopic
You can execute the `DeleteMyTopic` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyTopic(options?: useDataConnectMutationOptions<DeleteMyTopicData, FirebaseError, DeleteMyTopicVariables>): UseDataConnectMutationResult<DeleteMyTopicData, DeleteMyTopicVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyTopic(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyTopicData, FirebaseError, DeleteMyTopicVariables>): UseDataConnectMutationResult<DeleteMyTopicData, DeleteMyTopicVariables>;
```

### Variables
The `DeleteMyTopic` Mutation requires an argument of type `DeleteMyTopicVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyTopicVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyTopic` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyTopic` Mutation is of type `DeleteMyTopicData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyTopicData {
  topic_delete?: Topic_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyTopic`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyTopicVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyTopic } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyTopicComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyTopic();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyTopic(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyTopic(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyTopic(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyTopic` Mutation requires an argument of type `DeleteMyTopicVariables`:
  const deleteMyTopicVars: DeleteMyTopicVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyTopicVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyTopicVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.topic_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyNote
You can execute the `CreateMyNote` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyNote(options?: useDataConnectMutationOptions<CreateMyNoteData, FirebaseError, CreateMyNoteVariables>): UseDataConnectMutationResult<CreateMyNoteData, CreateMyNoteVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyNote(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyNoteData, FirebaseError, CreateMyNoteVariables>): UseDataConnectMutationResult<CreateMyNoteData, CreateMyNoteVariables>;
```

### Variables
The `CreateMyNote` Mutation requires an argument of type `CreateMyNoteVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyNoteVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
}
```
### Return Type
Recall that calling the `CreateMyNote` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyNote` Mutation is of type `CreateMyNoteData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyNoteData {
  note_insert: Note_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyNote`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyNote } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyNoteComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyNote();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyNote(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyNote(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyNote(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyNote` Mutation requires an argument of type `CreateMyNoteVariables`:
  const createMyNoteVars: CreateMyNoteVariables = {
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
    content: ..., 
  };
  mutation.mutate(createMyNoteVars);
  // Variables can be defined inline as well.
  mutation.mutate({ subjectId: ..., topicId: ..., title: ..., content: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyNoteVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.note_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyNote
You can execute the `UpdateMyNote` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyNote(options?: useDataConnectMutationOptions<UpdateMyNoteData, FirebaseError, UpdateMyNoteVariables>): UseDataConnectMutationResult<UpdateMyNoteData, UpdateMyNoteVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyNote(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyNoteData, FirebaseError, UpdateMyNoteVariables>): UseDataConnectMutationResult<UpdateMyNoteData, UpdateMyNoteVariables>;
```

### Variables
The `UpdateMyNote` Mutation requires an argument of type `UpdateMyNoteVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyNoteVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
  summary?: string | null;
  keyConcepts?: string | null;
}
```
### Return Type
Recall that calling the `UpdateMyNote` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyNote` Mutation is of type `UpdateMyNoteData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyNoteData {
  note_update?: Note_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyNote`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyNote } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyNoteComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyNote();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyNote(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyNote(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyNote(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyNote` Mutation requires an argument of type `UpdateMyNoteVariables`:
  const updateMyNoteVars: UpdateMyNoteVariables = {
    id: ..., 
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
    content: ..., 
    summary: ..., // optional
    keyConcepts: ..., // optional
  };
  mutation.mutate(updateMyNoteVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., subjectId: ..., topicId: ..., title: ..., content: ..., summary: ..., keyConcepts: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyNoteVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.note_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyNote
You can execute the `DeleteMyNote` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyNote(options?: useDataConnectMutationOptions<DeleteMyNoteData, FirebaseError, DeleteMyNoteVariables>): UseDataConnectMutationResult<DeleteMyNoteData, DeleteMyNoteVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyNote(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyNoteData, FirebaseError, DeleteMyNoteVariables>): UseDataConnectMutationResult<DeleteMyNoteData, DeleteMyNoteVariables>;
```

### Variables
The `DeleteMyNote` Mutation requires an argument of type `DeleteMyNoteVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyNoteVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyNote` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyNote` Mutation is of type `DeleteMyNoteData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyNoteData {
  note_delete?: Note_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyNote`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyNoteVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyNote } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyNoteComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyNote();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyNote(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyNote(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyNote(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyNote` Mutation requires an argument of type `DeleteMyNoteVariables`:
  const deleteMyNoteVars: DeleteMyNoteVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyNoteVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyNoteVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.note_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyStudyPreference
You can execute the `CreateMyStudyPreference` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyStudyPreference(options?: useDataConnectMutationOptions<CreateMyStudyPreferenceData, FirebaseError, CreateMyStudyPreferenceVariables>): UseDataConnectMutationResult<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyStudyPreference(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyStudyPreferenceData, FirebaseError, CreateMyStudyPreferenceVariables>): UseDataConnectMutationResult<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
```

### Variables
The `CreateMyStudyPreference` Mutation requires an argument of type `CreateMyStudyPreferenceVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}
```
### Return Type
Recall that calling the `CreateMyStudyPreference` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyStudyPreference` Mutation is of type `CreateMyStudyPreferenceData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyStudyPreferenceData {
  studyPreference_insert: StudyPreference_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyStudyPreference`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyStudyPreference } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyStudyPreferenceComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyStudyPreference();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyStudyPreference(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyPreference(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyPreference(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyStudyPreference` Mutation requires an argument of type `CreateMyStudyPreferenceVariables`:
  const createMyStudyPreferenceVars: CreateMyStudyPreferenceVariables = {
    weekdayMinutes: ..., 
    weekendMinutes: ..., 
    preferredPeriod: ..., 
  };
  mutation.mutate(createMyStudyPreferenceVars);
  // Variables can be defined inline as well.
  mutation.mutate({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyStudyPreferenceVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyPreference_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyStudyPreference
You can execute the `UpdateMyStudyPreference` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyStudyPreference(options?: useDataConnectMutationOptions<UpdateMyStudyPreferenceData, FirebaseError, UpdateMyStudyPreferenceVariables>): UseDataConnectMutationResult<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyStudyPreference(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyStudyPreferenceData, FirebaseError, UpdateMyStudyPreferenceVariables>): UseDataConnectMutationResult<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
```

### Variables
The `UpdateMyStudyPreference` Mutation requires an argument of type `UpdateMyStudyPreferenceVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}
```
### Return Type
Recall that calling the `UpdateMyStudyPreference` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyStudyPreference` Mutation is of type `UpdateMyStudyPreferenceData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyStudyPreferenceData {
  studyPreference_update?: StudyPreference_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyStudyPreference`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyStudyPreference } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyStudyPreferenceComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyStudyPreference();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyStudyPreference(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyPreference(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyPreference(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyStudyPreference` Mutation requires an argument of type `UpdateMyStudyPreferenceVariables`:
  const updateMyStudyPreferenceVars: UpdateMyStudyPreferenceVariables = {
    weekdayMinutes: ..., 
    weekendMinutes: ..., 
    preferredPeriod: ..., 
  };
  mutation.mutate(updateMyStudyPreferenceVars);
  // Variables can be defined inline as well.
  mutation.mutate({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyStudyPreferenceVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyPreference_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyProfile
You can execute the `UpdateMyProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyProfile(options?: useDataConnectMutationOptions<UpdateMyProfileData, FirebaseError, UpdateMyProfileVariables>): UseDataConnectMutationResult<UpdateMyProfileData, UpdateMyProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyProfile(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyProfileData, FirebaseError, UpdateMyProfileVariables>): UseDataConnectMutationResult<UpdateMyProfileData, UpdateMyProfileVariables>;
```

### Variables
The `UpdateMyProfile` Mutation requires an argument of type `UpdateMyProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyProfileVariables {
  name: string;
  university: string;
  onboardingCompleted: boolean;
}
```
### Return Type
Recall that calling the `UpdateMyProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyProfile` Mutation is of type `UpdateMyProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyProfileData {
  profile_update?: Profile_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyProfile` Mutation requires an argument of type `UpdateMyProfileVariables`:
  const updateMyProfileVars: UpdateMyProfileVariables = {
    name: ..., 
    university: ..., 
    onboardingCompleted: ..., 
  };
  mutation.mutate(updateMyProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ name: ..., university: ..., onboardingCompleted: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.profile_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyStudyPlan
You can execute the `CreateMyStudyPlan` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyStudyPlan(options?: useDataConnectMutationOptions<CreateMyStudyPlanData, FirebaseError, CreateMyStudyPlanVariables>): UseDataConnectMutationResult<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyStudyPlan(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyStudyPlanData, FirebaseError, CreateMyStudyPlanVariables>): UseDataConnectMutationResult<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
```

### Variables
The `CreateMyStudyPlan` Mutation requires an argument of type `CreateMyStudyPlanVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyStudyPlanVariables {
  version: number;
  summary?: string | null;
}
```
### Return Type
Recall that calling the `CreateMyStudyPlan` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyStudyPlan` Mutation is of type `CreateMyStudyPlanData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
  studyPlan_insert: StudyPlan_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyStudyPlan`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyStudyPlan } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyStudyPlanComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyStudyPlan();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyStudyPlan(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyPlan(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyPlan(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyStudyPlan` Mutation requires an argument of type `CreateMyStudyPlanVariables`:
  const createMyStudyPlanVars: CreateMyStudyPlanVariables = {
    version: ..., 
    summary: ..., // optional
  };
  mutation.mutate(createMyStudyPlanVars);
  // Variables can be defined inline as well.
  mutation.mutate({ version: ..., summary: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyStudyPlanVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyPlan_update);
    console.log(mutation.data.studyPlan_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyStudyPlan
You can execute the `UpdateMyStudyPlan` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyStudyPlan(options?: useDataConnectMutationOptions<UpdateMyStudyPlanData, FirebaseError, UpdateMyStudyPlanVariables>): UseDataConnectMutationResult<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyStudyPlan(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyStudyPlanData, FirebaseError, UpdateMyStudyPlanVariables>): UseDataConnectMutationResult<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
```

### Variables
The `UpdateMyStudyPlan` Mutation requires an argument of type `UpdateMyStudyPlanVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyStudyPlanVariables {
  id: UUIDString;
  summary?: string | null;
}
```
### Return Type
Recall that calling the `UpdateMyStudyPlan` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyStudyPlan` Mutation is of type `UpdateMyStudyPlanData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyStudyPlan`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyStudyPlan } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyStudyPlanComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyStudyPlan();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyStudyPlan(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyPlan(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyPlan(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyStudyPlan` Mutation requires an argument of type `UpdateMyStudyPlanVariables`:
  const updateMyStudyPlanVars: UpdateMyStudyPlanVariables = {
    id: ..., 
    summary: ..., // optional
  };
  mutation.mutate(updateMyStudyPlanVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., summary: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyStudyPlanVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyPlan_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyStudyPlan
You can execute the `DeleteMyStudyPlan` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyStudyPlan(options?: useDataConnectMutationOptions<DeleteMyStudyPlanData, FirebaseError, DeleteMyStudyPlanVariables>): UseDataConnectMutationResult<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyStudyPlan(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyStudyPlanData, FirebaseError, DeleteMyStudyPlanVariables>): UseDataConnectMutationResult<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
```

### Variables
The `DeleteMyStudyPlan` Mutation requires an argument of type `DeleteMyStudyPlanVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyStudyPlanVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyStudyPlan` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyStudyPlan` Mutation is of type `DeleteMyStudyPlanData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyStudyPlanData {
  studyPlan_delete?: StudyPlan_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyStudyPlan`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyStudyPlan } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyStudyPlanComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyStudyPlan();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyStudyPlan(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyStudyPlan(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyStudyPlan(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyStudyPlan` Mutation requires an argument of type `DeleteMyStudyPlanVariables`:
  const deleteMyStudyPlanVars: DeleteMyStudyPlanVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyStudyPlanVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyStudyPlanVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyPlan_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyStudyTask
You can execute the `CreateMyStudyTask` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyStudyTask(options?: useDataConnectMutationOptions<CreateMyStudyTaskData, FirebaseError, CreateMyStudyTaskVariables>): UseDataConnectMutationResult<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyStudyTask(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyStudyTaskData, FirebaseError, CreateMyStudyTaskVariables>): UseDataConnectMutationResult<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
```

### Variables
The `CreateMyStudyTask` Mutation requires an argument of type `CreateMyStudyTaskVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyStudyTaskVariables {
  planId: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}
```
### Return Type
Recall that calling the `CreateMyStudyTask` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyStudyTask` Mutation is of type `CreateMyStudyTaskData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyStudyTaskData {
  studyTask_insert: StudyTask_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyStudyTask`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyStudyTask } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyStudyTaskComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyStudyTask();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyStudyTask(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyTask(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyStudyTask(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyStudyTask` Mutation requires an argument of type `CreateMyStudyTaskVariables`:
  const createMyStudyTaskVars: CreateMyStudyTaskVariables = {
    planId: ..., 
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
    subjectName: ..., 
    date: ..., 
    durationMinutes: ..., 
    actualMinutes: ..., 
    priority: ..., 
    taskType: ..., 
    reason: ..., // optional
    completed: ..., 
    completedAt: ..., // optional
  };
  mutation.mutate(createMyStudyTaskVars);
  // Variables can be defined inline as well.
  mutation.mutate({ planId: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyStudyTaskVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyTask_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyStudyTask
You can execute the `UpdateMyStudyTask` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyStudyTask(options?: useDataConnectMutationOptions<UpdateMyStudyTaskData, FirebaseError, UpdateMyStudyTaskVariables>): UseDataConnectMutationResult<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyStudyTask(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyStudyTaskData, FirebaseError, UpdateMyStudyTaskVariables>): UseDataConnectMutationResult<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
```

### Variables
The `UpdateMyStudyTask` Mutation requires an argument of type `UpdateMyStudyTaskVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyStudyTaskVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}
```
### Return Type
Recall that calling the `UpdateMyStudyTask` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyStudyTask` Mutation is of type `UpdateMyStudyTaskData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyStudyTaskData {
  studyTask_update?: StudyTask_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyStudyTask`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyStudyTask } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyStudyTaskComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyStudyTask();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyStudyTask(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyTask(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyStudyTask(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyStudyTask` Mutation requires an argument of type `UpdateMyStudyTaskVariables`:
  const updateMyStudyTaskVars: UpdateMyStudyTaskVariables = {
    id: ..., 
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
    subjectName: ..., 
    date: ..., 
    durationMinutes: ..., 
    actualMinutes: ..., 
    priority: ..., 
    taskType: ..., 
    reason: ..., // optional
    completed: ..., 
    completedAt: ..., // optional
  };
  mutation.mutate(updateMyStudyTaskVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyStudyTaskVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyTask_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyStudyTask
You can execute the `DeleteMyStudyTask` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyStudyTask(options?: useDataConnectMutationOptions<DeleteMyStudyTaskData, FirebaseError, DeleteMyStudyTaskVariables>): UseDataConnectMutationResult<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyStudyTask(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyStudyTaskData, FirebaseError, DeleteMyStudyTaskVariables>): UseDataConnectMutationResult<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
```

### Variables
The `DeleteMyStudyTask` Mutation requires an argument of type `DeleteMyStudyTaskVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyStudyTaskVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyStudyTask` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyStudyTask` Mutation is of type `DeleteMyStudyTaskData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyStudyTaskData {
  studyTask_delete?: StudyTask_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyStudyTask`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyStudyTask } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyStudyTaskComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyStudyTask();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyStudyTask(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyStudyTask(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyStudyTask(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyStudyTask` Mutation requires an argument of type `DeleteMyStudyTaskVariables`:
  const deleteMyStudyTaskVars: DeleteMyStudyTaskVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyStudyTaskVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyStudyTaskVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.studyTask_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyQuiz
You can execute the `CreateMyQuiz` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyQuiz(options?: useDataConnectMutationOptions<CreateMyQuizData, FirebaseError, CreateMyQuizVariables>): UseDataConnectMutationResult<CreateMyQuizData, CreateMyQuizVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyQuiz(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyQuizData, FirebaseError, CreateMyQuizVariables>): UseDataConnectMutationResult<CreateMyQuizData, CreateMyQuizVariables>;
```

### Variables
The `CreateMyQuiz` Mutation requires an argument of type `CreateMyQuizVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyQuizVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}
```
### Return Type
Recall that calling the `CreateMyQuiz` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyQuiz` Mutation is of type `CreateMyQuizData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyQuizData {
  quiz_insert: Quiz_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyQuiz`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyQuiz } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyQuizComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyQuiz();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyQuiz(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyQuiz(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyQuiz(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyQuiz` Mutation requires an argument of type `CreateMyQuizVariables`:
  const createMyQuizVars: CreateMyQuizVariables = {
    subjectId: ..., // optional
    topicId: ..., // optional
    noteId: ..., // optional
    title: ..., 
    difficulty: ..., 
  };
  mutation.mutate(createMyQuizVars);
  // Variables can be defined inline as well.
  mutation.mutate({ subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyQuizVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quiz_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyQuiz
You can execute the `UpdateMyQuiz` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyQuiz(options?: useDataConnectMutationOptions<UpdateMyQuizData, FirebaseError, UpdateMyQuizVariables>): UseDataConnectMutationResult<UpdateMyQuizData, UpdateMyQuizVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyQuiz(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyQuizData, FirebaseError, UpdateMyQuizVariables>): UseDataConnectMutationResult<UpdateMyQuizData, UpdateMyQuizVariables>;
```

### Variables
The `UpdateMyQuiz` Mutation requires an argument of type `UpdateMyQuizVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyQuizVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}
```
### Return Type
Recall that calling the `UpdateMyQuiz` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyQuiz` Mutation is of type `UpdateMyQuizData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyQuizData {
  quiz_update?: Quiz_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyQuiz`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyQuiz } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyQuizComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyQuiz();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyQuiz(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyQuiz(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyQuiz(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyQuiz` Mutation requires an argument of type `UpdateMyQuizVariables`:
  const updateMyQuizVars: UpdateMyQuizVariables = {
    id: ..., 
    subjectId: ..., // optional
    topicId: ..., // optional
    noteId: ..., // optional
    title: ..., 
    difficulty: ..., 
  };
  mutation.mutate(updateMyQuizVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyQuizVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quiz_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyQuiz
You can execute the `DeleteMyQuiz` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyQuiz(options?: useDataConnectMutationOptions<DeleteMyQuizData, FirebaseError, DeleteMyQuizVariables>): UseDataConnectMutationResult<DeleteMyQuizData, DeleteMyQuizVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyQuiz(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyQuizData, FirebaseError, DeleteMyQuizVariables>): UseDataConnectMutationResult<DeleteMyQuizData, DeleteMyQuizVariables>;
```

### Variables
The `DeleteMyQuiz` Mutation requires an argument of type `DeleteMyQuizVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyQuizVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyQuiz` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyQuiz` Mutation is of type `DeleteMyQuizData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyQuizData {
  quiz_delete?: Quiz_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyQuiz`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyQuizVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyQuiz } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyQuizComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyQuiz();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyQuiz(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyQuiz(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyQuiz(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyQuiz` Mutation requires an argument of type `DeleteMyQuizVariables`:
  const deleteMyQuizVars: DeleteMyQuizVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyQuizVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyQuizVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quiz_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyQuizQuestion
You can execute the `CreateMyQuizQuestion` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyQuizQuestion(options?: useDataConnectMutationOptions<CreateMyQuizQuestionData, FirebaseError, CreateMyQuizQuestionVariables>): UseDataConnectMutationResult<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyQuizQuestion(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyQuizQuestionData, FirebaseError, CreateMyQuizQuestionVariables>): UseDataConnectMutationResult<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
```

### Variables
The `CreateMyQuizQuestion` Mutation requires an argument of type `CreateMyQuizQuestionVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyQuizQuestionVariables {
  quizId: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}
```
### Return Type
Recall that calling the `CreateMyQuizQuestion` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyQuizQuestion` Mutation is of type `CreateMyQuizQuestionData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyQuizQuestionData {
  quizQuestion_insert: QuizQuestion_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyQuizQuestion`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyQuizQuestion } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyQuizQuestionComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyQuizQuestion();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyQuizQuestion(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyQuizQuestion(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyQuizQuestion(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyQuizQuestion` Mutation requires an argument of type `CreateMyQuizQuestionVariables`:
  const createMyQuizQuestionVars: CreateMyQuizQuestionVariables = {
    quizId: ..., 
    question: ..., 
    type: ..., 
    options: ..., 
    answer: ..., 
    explanation: ..., 
  };
  mutation.mutate(createMyQuizQuestionVars);
  // Variables can be defined inline as well.
  mutation.mutate({ quizId: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyQuizQuestionVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quizQuestion_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyQuizQuestion
You can execute the `UpdateMyQuizQuestion` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyQuizQuestion(options?: useDataConnectMutationOptions<UpdateMyQuizQuestionData, FirebaseError, UpdateMyQuizQuestionVariables>): UseDataConnectMutationResult<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyQuizQuestion(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyQuizQuestionData, FirebaseError, UpdateMyQuizQuestionVariables>): UseDataConnectMutationResult<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
```

### Variables
The `UpdateMyQuizQuestion` Mutation requires an argument of type `UpdateMyQuizQuestionVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyQuizQuestionVariables {
  id: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}
```
### Return Type
Recall that calling the `UpdateMyQuizQuestion` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyQuizQuestion` Mutation is of type `UpdateMyQuizQuestionData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyQuizQuestionData {
  quizQuestion_update?: QuizQuestion_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyQuizQuestion`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyQuizQuestion } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyQuizQuestionComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyQuizQuestion();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyQuizQuestion(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyQuizQuestion(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyQuizQuestion(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyQuizQuestion` Mutation requires an argument of type `UpdateMyQuizQuestionVariables`:
  const updateMyQuizQuestionVars: UpdateMyQuizQuestionVariables = {
    id: ..., 
    question: ..., 
    type: ..., 
    options: ..., 
    answer: ..., 
    explanation: ..., 
  };
  mutation.mutate(updateMyQuizQuestionVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyQuizQuestionVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quizQuestion_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyQuizQuestion
You can execute the `DeleteMyQuizQuestion` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyQuizQuestion(options?: useDataConnectMutationOptions<DeleteMyQuizQuestionData, FirebaseError, DeleteMyQuizQuestionVariables>): UseDataConnectMutationResult<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyQuizQuestion(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyQuizQuestionData, FirebaseError, DeleteMyQuizQuestionVariables>): UseDataConnectMutationResult<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
```

### Variables
The `DeleteMyQuizQuestion` Mutation requires an argument of type `DeleteMyQuizQuestionVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyQuizQuestionVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyQuizQuestion` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyQuizQuestion` Mutation is of type `DeleteMyQuizQuestionData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyQuizQuestionData {
  quizQuestion_delete?: QuizQuestion_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyQuizQuestion`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyQuizQuestion } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyQuizQuestionComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyQuizQuestion();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyQuizQuestion(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyQuizQuestion(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyQuizQuestion(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyQuizQuestion` Mutation requires an argument of type `DeleteMyQuizQuestionVariables`:
  const deleteMyQuizQuestionVars: DeleteMyQuizQuestionVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyQuizQuestionVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyQuizQuestionVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quizQuestion_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## RecordMyQuizAttempt
You can execute the `RecordMyQuizAttempt` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useRecordMyQuizAttempt(options?: useDataConnectMutationOptions<RecordMyQuizAttemptData, FirebaseError, RecordMyQuizAttemptVariables>): UseDataConnectMutationResult<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useRecordMyQuizAttempt(dc: DataConnect, options?: useDataConnectMutationOptions<RecordMyQuizAttemptData, FirebaseError, RecordMyQuizAttemptVariables>): UseDataConnectMutationResult<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
```

### Variables
The `RecordMyQuizAttempt` Mutation requires an argument of type `RecordMyQuizAttemptVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface RecordMyQuizAttemptVariables {
  quizId: UUIDString;
  score: number;
  totalQuestions: number;
}
```
### Return Type
Recall that calling the `RecordMyQuizAttempt` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `RecordMyQuizAttempt` Mutation is of type `RecordMyQuizAttemptData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface RecordMyQuizAttemptData {
  quizAttempt_insert: QuizAttempt_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `RecordMyQuizAttempt`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, RecordMyQuizAttemptVariables } from '@smartstudy/dataconnect-client-generated';
import { useRecordMyQuizAttempt } from '@smartstudy/dataconnect-client-generated/react'

export default function RecordMyQuizAttemptComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useRecordMyQuizAttempt();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useRecordMyQuizAttempt(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useRecordMyQuizAttempt(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useRecordMyQuizAttempt(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useRecordMyQuizAttempt` Mutation requires an argument of type `RecordMyQuizAttemptVariables`:
  const recordMyQuizAttemptVars: RecordMyQuizAttemptVariables = {
    quizId: ..., 
    score: ..., 
    totalQuestions: ..., 
  };
  mutation.mutate(recordMyQuizAttemptVars);
  // Variables can be defined inline as well.
  mutation.mutate({ quizId: ..., score: ..., totalQuestions: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(recordMyQuizAttemptVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.quizAttempt_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyFlashcardDeck
You can execute the `CreateMyFlashcardDeck` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyFlashcardDeck(options?: useDataConnectMutationOptions<CreateMyFlashcardDeckData, FirebaseError, CreateMyFlashcardDeckVariables>): UseDataConnectMutationResult<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyFlashcardDeck(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyFlashcardDeckData, FirebaseError, CreateMyFlashcardDeckVariables>): UseDataConnectMutationResult<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
```

### Variables
The `CreateMyFlashcardDeck` Mutation requires an argument of type `CreateMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyFlashcardDeckVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}
```
### Return Type
Recall that calling the `CreateMyFlashcardDeck` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyFlashcardDeck` Mutation is of type `CreateMyFlashcardDeckData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyFlashcardDeckData {
  flashcardDeck_insert: FlashcardDeck_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyFlashcardDeck`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyFlashcardDeck } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyFlashcardDeckComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyFlashcardDeck();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyFlashcardDeck(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyFlashcardDeck(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyFlashcardDeck(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyFlashcardDeck` Mutation requires an argument of type `CreateMyFlashcardDeckVariables`:
  const createMyFlashcardDeckVars: CreateMyFlashcardDeckVariables = {
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
  };
  mutation.mutate(createMyFlashcardDeckVars);
  // Variables can be defined inline as well.
  mutation.mutate({ subjectId: ..., topicId: ..., title: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyFlashcardDeckVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcardDeck_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyFlashcardDeck
You can execute the `UpdateMyFlashcardDeck` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyFlashcardDeck(options?: useDataConnectMutationOptions<UpdateMyFlashcardDeckData, FirebaseError, UpdateMyFlashcardDeckVariables>): UseDataConnectMutationResult<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyFlashcardDeck(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyFlashcardDeckData, FirebaseError, UpdateMyFlashcardDeckVariables>): UseDataConnectMutationResult<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
```

### Variables
The `UpdateMyFlashcardDeck` Mutation requires an argument of type `UpdateMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyFlashcardDeckVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}
```
### Return Type
Recall that calling the `UpdateMyFlashcardDeck` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyFlashcardDeck` Mutation is of type `UpdateMyFlashcardDeckData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyFlashcardDeckData {
  flashcardDeck_update?: FlashcardDeck_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyFlashcardDeck`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyFlashcardDeck } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyFlashcardDeckComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyFlashcardDeck();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyFlashcardDeck(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyFlashcardDeck(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyFlashcardDeck(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyFlashcardDeck` Mutation requires an argument of type `UpdateMyFlashcardDeckVariables`:
  const updateMyFlashcardDeckVars: UpdateMyFlashcardDeckVariables = {
    id: ..., 
    subjectId: ..., // optional
    topicId: ..., // optional
    title: ..., 
  };
  mutation.mutate(updateMyFlashcardDeckVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., subjectId: ..., topicId: ..., title: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyFlashcardDeckVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcardDeck_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyFlashcardDeck
You can execute the `DeleteMyFlashcardDeck` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyFlashcardDeck(options?: useDataConnectMutationOptions<DeleteMyFlashcardDeckData, FirebaseError, DeleteMyFlashcardDeckVariables>): UseDataConnectMutationResult<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyFlashcardDeck(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyFlashcardDeckData, FirebaseError, DeleteMyFlashcardDeckVariables>): UseDataConnectMutationResult<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
```

### Variables
The `DeleteMyFlashcardDeck` Mutation requires an argument of type `DeleteMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyFlashcardDeckVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyFlashcardDeck` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyFlashcardDeck` Mutation is of type `DeleteMyFlashcardDeckData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyFlashcardDeckData {
  flashcardDeck_delete?: FlashcardDeck_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyFlashcardDeck`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyFlashcardDeck } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyFlashcardDeckComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyFlashcardDeck();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyFlashcardDeck(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyFlashcardDeck(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyFlashcardDeck(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyFlashcardDeck` Mutation requires an argument of type `DeleteMyFlashcardDeckVariables`:
  const deleteMyFlashcardDeckVars: DeleteMyFlashcardDeckVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyFlashcardDeckVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyFlashcardDeckVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcardDeck_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateMyFlashcard
You can execute the `CreateMyFlashcard` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useCreateMyFlashcard(options?: useDataConnectMutationOptions<CreateMyFlashcardData, FirebaseError, CreateMyFlashcardVariables>): UseDataConnectMutationResult<CreateMyFlashcardData, CreateMyFlashcardVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateMyFlashcard(dc: DataConnect, options?: useDataConnectMutationOptions<CreateMyFlashcardData, FirebaseError, CreateMyFlashcardVariables>): UseDataConnectMutationResult<CreateMyFlashcardData, CreateMyFlashcardVariables>;
```

### Variables
The `CreateMyFlashcard` Mutation requires an argument of type `CreateMyFlashcardVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateMyFlashcardVariables {
  deckId: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
}
```
### Return Type
Recall that calling the `CreateMyFlashcard` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateMyFlashcard` Mutation is of type `CreateMyFlashcardData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateMyFlashcardData {
  flashcard_insert: Flashcard_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateMyFlashcard`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';
import { useCreateMyFlashcard } from '@smartstudy/dataconnect-client-generated/react'

export default function CreateMyFlashcardComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateMyFlashcard();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateMyFlashcard(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyFlashcard(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateMyFlashcard(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateMyFlashcard` Mutation requires an argument of type `CreateMyFlashcardVariables`:
  const createMyFlashcardVars: CreateMyFlashcardVariables = {
    deckId: ..., 
    topicId: ..., // optional
    front: ..., 
    back: ..., 
  };
  mutation.mutate(createMyFlashcardVars);
  // Variables can be defined inline as well.
  mutation.mutate({ deckId: ..., topicId: ..., front: ..., back: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createMyFlashcardVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcard_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyFlashcard
You can execute the `UpdateMyFlashcard` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyFlashcard(options?: useDataConnectMutationOptions<UpdateMyFlashcardData, FirebaseError, UpdateMyFlashcardVariables>): UseDataConnectMutationResult<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyFlashcard(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyFlashcardData, FirebaseError, UpdateMyFlashcardVariables>): UseDataConnectMutationResult<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
```

### Variables
The `UpdateMyFlashcard` Mutation requires an argument of type `UpdateMyFlashcardVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyFlashcardVariables {
  id: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
  reviewStage: number;
  lastReviewedAt?: TimestampString | null;
  nextReviewAt?: TimestampString | null;
}
```
### Return Type
Recall that calling the `UpdateMyFlashcard` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyFlashcard` Mutation is of type `UpdateMyFlashcardData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyFlashcardData {
  flashcard_update?: Flashcard_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyFlashcard`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyFlashcard } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyFlashcardComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyFlashcard();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyFlashcard(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyFlashcard(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyFlashcard(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyFlashcard` Mutation requires an argument of type `UpdateMyFlashcardVariables`:
  const updateMyFlashcardVars: UpdateMyFlashcardVariables = {
    id: ..., 
    topicId: ..., // optional
    front: ..., 
    back: ..., 
    reviewStage: ..., 
    lastReviewedAt: ..., // optional
    nextReviewAt: ..., // optional
  };
  mutation.mutate(updateMyFlashcardVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., topicId: ..., front: ..., back: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyFlashcardVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcard_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteMyFlashcard
You can execute the `DeleteMyFlashcard` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteMyFlashcard(options?: useDataConnectMutationOptions<DeleteMyFlashcardData, FirebaseError, DeleteMyFlashcardVariables>): UseDataConnectMutationResult<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteMyFlashcard(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteMyFlashcardData, FirebaseError, DeleteMyFlashcardVariables>): UseDataConnectMutationResult<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
```

### Variables
The `DeleteMyFlashcard` Mutation requires an argument of type `DeleteMyFlashcardVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteMyFlashcardVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteMyFlashcard` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteMyFlashcard` Mutation is of type `DeleteMyFlashcardData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteMyFlashcardData {
  flashcard_delete?: Flashcard_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteMyFlashcard`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';
import { useDeleteMyFlashcard } from '@smartstudy/dataconnect-client-generated/react'

export default function DeleteMyFlashcardComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteMyFlashcard();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteMyFlashcard(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyFlashcard(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteMyFlashcard(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteMyFlashcard` Mutation requires an argument of type `DeleteMyFlashcardVariables`:
  const deleteMyFlashcardVars: DeleteMyFlashcardVariables = {
    id: ..., 
  };
  mutation.mutate(deleteMyFlashcardVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteMyFlashcardVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.flashcard_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## AdminCreateUserGamificationProfile
You can execute the `AdminCreateUserGamificationProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useAdminCreateUserGamificationProfile(options?: useDataConnectMutationOptions<AdminCreateUserGamificationProfileData, FirebaseError, AdminCreateUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useAdminCreateUserGamificationProfile(dc: DataConnect, options?: useDataConnectMutationOptions<AdminCreateUserGamificationProfileData, FirebaseError, AdminCreateUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
```

### Variables
The `AdminCreateUserGamificationProfile` Mutation requires an argument of type `AdminCreateUserGamificationProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface AdminCreateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}
```
### Return Type
Recall that calling the `AdminCreateUserGamificationProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `AdminCreateUserGamificationProfile` Mutation is of type `AdminCreateUserGamificationProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface AdminCreateUserGamificationProfileData {
  gamificationProfile_insert: GamificationProfile_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `AdminCreateUserGamificationProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, AdminCreateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useAdminCreateUserGamificationProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function AdminCreateUserGamificationProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useAdminCreateUserGamificationProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useAdminCreateUserGamificationProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminCreateUserGamificationProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminCreateUserGamificationProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useAdminCreateUserGamificationProfile` Mutation requires an argument of type `AdminCreateUserGamificationProfileVariables`:
  const adminCreateUserGamificationProfileVars: AdminCreateUserGamificationProfileVariables = {
    userId: ..., 
    xp: ..., 
    level: ..., 
    streakDays: ..., 
    lastStudyDate: ..., // optional
  };
  mutation.mutate(adminCreateUserGamificationProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(adminCreateUserGamificationProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gamificationProfile_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## AdminUpdateUserGamificationProfile
You can execute the `AdminUpdateUserGamificationProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useAdminUpdateUserGamificationProfile(options?: useDataConnectMutationOptions<AdminUpdateUserGamificationProfileData, FirebaseError, AdminUpdateUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useAdminUpdateUserGamificationProfile(dc: DataConnect, options?: useDataConnectMutationOptions<AdminUpdateUserGamificationProfileData, FirebaseError, AdminUpdateUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
```

### Variables
The `AdminUpdateUserGamificationProfile` Mutation requires an argument of type `AdminUpdateUserGamificationProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface AdminUpdateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}
```
### Return Type
Recall that calling the `AdminUpdateUserGamificationProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `AdminUpdateUserGamificationProfile` Mutation is of type `AdminUpdateUserGamificationProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface AdminUpdateUserGamificationProfileData {
  gamificationProfile_update?: GamificationProfile_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `AdminUpdateUserGamificationProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, AdminUpdateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useAdminUpdateUserGamificationProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function AdminUpdateUserGamificationProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useAdminUpdateUserGamificationProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useAdminUpdateUserGamificationProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminUpdateUserGamificationProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminUpdateUserGamificationProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useAdminUpdateUserGamificationProfile` Mutation requires an argument of type `AdminUpdateUserGamificationProfileVariables`:
  const adminUpdateUserGamificationProfileVars: AdminUpdateUserGamificationProfileVariables = {
    userId: ..., 
    xp: ..., 
    level: ..., 
    streakDays: ..., 
    lastStudyDate: ..., // optional
  };
  mutation.mutate(adminUpdateUserGamificationProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(adminUpdateUserGamificationProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gamificationProfile_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## AdminDeleteUserGamificationProfile
You can execute the `AdminDeleteUserGamificationProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useAdminDeleteUserGamificationProfile(options?: useDataConnectMutationOptions<AdminDeleteUserGamificationProfileData, FirebaseError, AdminDeleteUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useAdminDeleteUserGamificationProfile(dc: DataConnect, options?: useDataConnectMutationOptions<AdminDeleteUserGamificationProfileData, FirebaseError, AdminDeleteUserGamificationProfileVariables>): UseDataConnectMutationResult<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
```

### Variables
The `AdminDeleteUserGamificationProfile` Mutation requires an argument of type `AdminDeleteUserGamificationProfileVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface AdminDeleteUserGamificationProfileVariables {
  userId: string;
}
```
### Return Type
Recall that calling the `AdminDeleteUserGamificationProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `AdminDeleteUserGamificationProfile` Mutation is of type `AdminDeleteUserGamificationProfileData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface AdminDeleteUserGamificationProfileData {
  gamificationProfile_delete?: GamificationProfile_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `AdminDeleteUserGamificationProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, AdminDeleteUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';
import { useAdminDeleteUserGamificationProfile } from '@smartstudy/dataconnect-client-generated/react'

export default function AdminDeleteUserGamificationProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useAdminDeleteUserGamificationProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useAdminDeleteUserGamificationProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminDeleteUserGamificationProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminDeleteUserGamificationProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useAdminDeleteUserGamificationProfile` Mutation requires an argument of type `AdminDeleteUserGamificationProfileVariables`:
  const adminDeleteUserGamificationProfileVars: AdminDeleteUserGamificationProfileVariables = {
    userId: ..., 
  };
  mutation.mutate(adminDeleteUserGamificationProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(adminDeleteUserGamificationProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gamificationProfile_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## AdminCreateUserAchievement
You can execute the `AdminCreateUserAchievement` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useAdminCreateUserAchievement(options?: useDataConnectMutationOptions<AdminCreateUserAchievementData, FirebaseError, AdminCreateUserAchievementVariables>): UseDataConnectMutationResult<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useAdminCreateUserAchievement(dc: DataConnect, options?: useDataConnectMutationOptions<AdminCreateUserAchievementData, FirebaseError, AdminCreateUserAchievementVariables>): UseDataConnectMutationResult<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
```

### Variables
The `AdminCreateUserAchievement` Mutation requires an argument of type `AdminCreateUserAchievementVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface AdminCreateUserAchievementVariables {
  userId: string;
  achievementKey: string;
}
```
### Return Type
Recall that calling the `AdminCreateUserAchievement` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `AdminCreateUserAchievement` Mutation is of type `AdminCreateUserAchievementData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface AdminCreateUserAchievementData {
  userAchievement_insert: UserAchievement_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `AdminCreateUserAchievement`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, AdminCreateUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';
import { useAdminCreateUserAchievement } from '@smartstudy/dataconnect-client-generated/react'

export default function AdminCreateUserAchievementComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useAdminCreateUserAchievement();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useAdminCreateUserAchievement(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminCreateUserAchievement(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminCreateUserAchievement(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useAdminCreateUserAchievement` Mutation requires an argument of type `AdminCreateUserAchievementVariables`:
  const adminCreateUserAchievementVars: AdminCreateUserAchievementVariables = {
    userId: ..., 
    achievementKey: ..., 
  };
  mutation.mutate(adminCreateUserAchievementVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., achievementKey: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(adminCreateUserAchievementVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.userAchievement_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## AdminDeleteUserAchievement
You can execute the `AdminDeleteUserAchievement` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useAdminDeleteUserAchievement(options?: useDataConnectMutationOptions<AdminDeleteUserAchievementData, FirebaseError, AdminDeleteUserAchievementVariables>): UseDataConnectMutationResult<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useAdminDeleteUserAchievement(dc: DataConnect, options?: useDataConnectMutationOptions<AdminDeleteUserAchievementData, FirebaseError, AdminDeleteUserAchievementVariables>): UseDataConnectMutationResult<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
```

### Variables
The `AdminDeleteUserAchievement` Mutation requires an argument of type `AdminDeleteUserAchievementVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface AdminDeleteUserAchievementVariables {
  userId: string;
  achievementKey: string;
}
```
### Return Type
Recall that calling the `AdminDeleteUserAchievement` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `AdminDeleteUserAchievement` Mutation is of type `AdminDeleteUserAchievementData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface AdminDeleteUserAchievementData {
  userAchievement_delete?: UserAchievement_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `AdminDeleteUserAchievement`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, AdminDeleteUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';
import { useAdminDeleteUserAchievement } from '@smartstudy/dataconnect-client-generated/react'

export default function AdminDeleteUserAchievementComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useAdminDeleteUserAchievement();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useAdminDeleteUserAchievement(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminDeleteUserAchievement(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useAdminDeleteUserAchievement(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useAdminDeleteUserAchievement` Mutation requires an argument of type `AdminDeleteUserAchievementVariables`:
  const adminDeleteUserAchievementVars: AdminDeleteUserAchievementVariables = {
    userId: ..., 
    achievementKey: ..., 
  };
  mutation.mutate(adminDeleteUserAchievementVars);
  // Variables can be defined inline as well.
  mutation.mutate({ userId: ..., achievementKey: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(adminDeleteUserAchievementVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.userAchievement_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateMyTopicReview
You can execute the `UpdateMyTopicReview` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [client/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateMyTopicReview(options?: useDataConnectMutationOptions<UpdateMyTopicReviewData, FirebaseError, UpdateMyTopicReviewVariables>): UseDataConnectMutationResult<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateMyTopicReview(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateMyTopicReviewData, FirebaseError, UpdateMyTopicReviewVariables>): UseDataConnectMutationResult<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
```

### Variables
The `UpdateMyTopicReview` Mutation requires an argument of type `UpdateMyTopicReviewVariables`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateMyTopicReviewVariables {
  id: UUIDString;
  reviewStage: number;
  lastReviewedAt: TimestampString;
  nextReviewAt?: TimestampString | null;
  status: TopicStatus;
}
```
### Return Type
Recall that calling the `UpdateMyTopicReview` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateMyTopicReview` Mutation is of type `UpdateMyTopicReviewData`, which is defined in [client/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateMyTopicReviewData {
  topic_update?: Topic_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateMyTopicReview`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateMyTopicReviewVariables } from '@smartstudy/dataconnect-client-generated';
import { useUpdateMyTopicReview } from '@smartstudy/dataconnect-client-generated/react'

export default function UpdateMyTopicReviewComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateMyTopicReview();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateMyTopicReview(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyTopicReview(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateMyTopicReview(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateMyTopicReview` Mutation requires an argument of type `UpdateMyTopicReviewVariables`:
  const updateMyTopicReviewVars: UpdateMyTopicReviewVariables = {
    id: ..., 
    reviewStage: ..., 
    lastReviewedAt: ..., 
    nextReviewAt: ..., // optional
    status: ..., 
  };
  mutation.mutate(updateMyTopicReviewVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., status: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateMyTopicReviewVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.topic_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

